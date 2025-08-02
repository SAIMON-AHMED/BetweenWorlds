// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/common/ERC2981.sol";

contract BetweenWorlds is ERC721URIStorage, ERC2981, Ownable, ReentrancyGuard {
  uint256 public constant MAX_SUPPLY = 30;
  uint256 public totalMinted;
  uint256 public constant PRICE = 0.01 ether;

  string private _baseTokenURI;
  bool public isMetadataFrozen = false;

  event NFTMinted(address indexed minter, uint256 tokenId);
  event BaseURIChanged(string newBaseURI);
  event MetadataFrozen();

  error InsufficientPayment();
  error MaxSupplyReached();
  error MetadataAlreadyFrozen();

  constructor(
    address royaltyReceiver,
    uint96 royaltyFeeNumerator,
    string memory initialBaseURI
  ) ERC721("BetweenWorlds", "BWNFT") Ownable(msg.sender) {
    _baseTokenURI = initialBaseURI;
    _setDefaultRoyalty(royaltyReceiver, royaltyFeeNumerator);
  }

  function mint() external payable nonReentrant {
    if (msg.value < PRICE) revert InsufficientPayment();
    if (totalMinted >= MAX_SUPPLY) revert MaxSupplyReached();

    totalMinted++;
    _safeMint(msg.sender, totalMinted);
    _setTokenURI(totalMinted, string.concat(_baseTokenURI, _toString(totalMinted), ".json"));

    emit NFTMinted(msg.sender, totalMinted);

    if (msg.value > PRICE) {
      payable(msg.sender).transfer(msg.value - PRICE);
    }
  }

  function setBaseURI(string memory newURI) external onlyOwner {
    if (isMetadataFrozen) revert MetadataAlreadyFrozen();
    _baseTokenURI = newURI;
    emit BaseURIChanged(newURI);
  }

  function baseURI() external view returns (string memory) {
    return _baseTokenURI;
  }

  function freezeMetadata() external onlyOwner {
    if (isMetadataFrozen) revert MetadataAlreadyFrozen();
    isMetadataFrozen = true;
    emit MetadataFrozen();
  }

  function setRoyaltyInfo(address receiver, uint96 feeNumerator) external onlyOwner {
    _setDefaultRoyalty(receiver, feeNumerator);
  }

  function withdraw() external onlyOwner {
    payable(msg.sender).transfer(address(this).balance);
  }

  function supportsInterface(bytes4 interfaceId)
  public
  view
  override(ERC721URIStorage, ERC2981)
  returns (bool)
  {
    return super.supportsInterface(interfaceId);
  }


  // Internal helper to convert uint to string
  function _toString(uint256 value) internal pure returns (string memory) {
    if (value == 0) return "0";
    uint256 temp = value;
    uint256 digits;
    while (temp != 0) {
      digits++;
      temp /= 10;
    }
    bytes memory buffer = new bytes(digits);
    while (value != 0) {
      digits -= 1;
      buffer[digits] = bytes1(uint8(48 + uint256(value % 10)));
      value /= 10;
    }
    return string(buffer);
  }
}
